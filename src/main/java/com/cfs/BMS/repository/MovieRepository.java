package com.cfs.BMS.repository;

import com.cfs.BMS.entity.Movie;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import java.util.List;

public interface MovieRepository extends JpaRepository<Movie, Long> {
  @Query("select m from Movie m where m.listedOn = (select max(s.listedOn) from Movie s) order by m.releaseDate desc, m.title")
  List<Movie> findNowShowing();

  Page<Movie> findByGenreIgnoreCase(String genre, Pageable pageable);
  Page<Movie> findByLanguageIgnoreCase(String language, Pageable pageable);
  Page<Movie> findByTitleContainingIgnoreCase(String title, Pageable pageable);

}
